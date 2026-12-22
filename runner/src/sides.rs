//! Booting PHP for each side, and preparing each example's request.
//!
//! The runtime side boots the native areas `speedyspec-php-runtime/src/worker.rs` boots, built the same way, in the
//! same order. Both sides boot the request-scoped `SpeedySpec\\Hooks\\Hook` registry (`RequestHooksArea`, copied in
//! `request_hooks.rs` because the worker's is private), because PHP always registers that class. The worker's
//! `NextWakeArea`, `boot_database`, the port areas and the Secrets API's composition root are private too:
//! `wake.rs`, `database.rs`, `ports.rs` and `secrets.rs` are copies. `tests/areas.rs` fails
//! when the worker boots an area, or builds or wires one, differently from this file.

use std::rc::Rc;

use speedyspec_container::Container;
use speedyspec_container_php::ContainerArea;
use speedyspec_php::{BootOptions, NativeArea, Output, Php};
use speedyspec_secrets_php::SecretsArea;
use speedyspec_wp_crypto_php::CryptoArea;
use speedyspec_wp_crypto_sodium::Sodium;
use speedyspec_wp_hooks::{HookStore, WpHookApi};
use speedyspec_wp_hooks_memory::MemoryHookStore;
use speedyspec_wp_hooks_php::{HOOK_STORE, PhpHookStore, WpHooksArea};
use speedyspec_wp_media_contracts::{MediaInfo, MediaReader, MediaSource, ProbeLimits, ReadError};
use speedyspec_wp_media_php::MediaArea;
use speedyspec_wp_meta_php::MetaArea;
use speedyspec_wp_password_php::PasswordArea;
use speedyspec_wp_posts_php::PostsArea;
use speedyspec_wp_query_php::QueryArea;
use speedyspec_wp_plugins_php::PluginsArea;
use speedyspec_wp_taxonomy_php::TaxonomyArea;
use speedyspec_wp_text_diff_php::TextDiffArea;
use speedyspec_wp_users_php::UsersArea;

use crate::Side;
use crate::database::{WorkerDatabase, boot_database, database_config};
use crate::manifest::{Manifest, ManifestExample};
use crate::request_hooks::{RequestHooks, RequestHooksArea};
use crate::wake::{NextWake, NextWakeArea};

/// PHP, booted once for the process, and the runtime side's database when its environment names one.
pub struct Booted {
    pub php: Php,
    database: Option<WorkerDatabase>,
}

impl Booted {
    /// Whether the runtime side booted the database areas, the users area among them (`database.rs`).
    pub fn has_users_area(&self) -> bool {
        self.database.is_some()
    }

    /// Ends an example as the worker ends a request: a transaction it left open is rolled back, and the
    /// connections stay.
    pub fn end_example(&self) -> Result<(), String> {
        match &self.database {
            Some(database) => database
                .registry
                .reset_all()
                .map_err(|e| format!("an open transaction: {e}")),
            None => Ok(()),
        }
    }
}

/// Boots PHP once for the process. PHP's own output goes to stderr, so an example's stray output never mixes with
/// the JSON on stdout.
pub fn boot(side: Side) -> Result<Booted, String> {
    let legacy = Rc::new(RequestHooks::new());
    let (areas, database) = match side {
        Side::WordPress => (
            vec![Rc::new(RequestHooksArea(legacy.clone())) as Rc<dyn NativeArea>],
            None,
        ),
        Side::Runtime => runtime_areas(&legacy)?,
    };
    let php = Php::boot(BootOptions {
        hooks: legacy,
        preload: &[],
        areas,
        strip_native_under: Vec::new(),
    })
    .map_err(|e| format!("booting PHP: {e}"))?;
    php.redirect_output(Output::Stderr);
    Ok(Booted { php, database })
}

/// WordPress's password functions, with WordPress's rules bound in `container` under their pluggable ports.
fn password_area(hooks: Rc<WpHookApi>, container: &Rc<Container>, sodium: Sodium) -> PasswordArea {
    let area = PasswordArea::new(hooks, container.clone(), Rc::new(sodium));
    area.bind_defaults();
    area
}

/// `wp_text_diff()`, with WordPress's implementation bound in `container` under its pluggable port.
fn text_diff_area(hooks: Rc<WpHookApi>, container: &Rc<Container>) -> TextDiffArea {
    let area = TextDiffArea::new(hooks, container.clone());
    area.bind_defaults();
    area
}

/// A reader that always fails, as the worker's `MediaUnavailable` does when it can't start probe children. The
/// worker reads media in `media-probe` children of its own binary, through a shared result cache; the runner has
/// neither, and reflection and the examples so far don't read media. Declaring the API needs only a bound reader.
struct MediaUnavailable;

impl MediaReader for MediaUnavailable {
    fn read(&self, _: MediaSource, _: &ProbeLimits) -> Result<MediaInfo, ReadError> {
        Err(ReadError::Crashed(
            "the guide's examples runner reads no media".to_string(),
        ))
    }
}

/// WordPress's media functions, over [`MediaUnavailable`].
fn media_area(hooks: Rc<WpHookApi>, container: &Rc<Container>) -> MediaArea {
    let limits = ProbeLimits::default();
    let area = MediaArea::new(hooks, container.clone(), limits);
    area.bind_defaults(Rc::new(MediaUnavailable));
    area
}

/// The runtime side's areas, and its database if it has one.
type RuntimeAreas = (Vec<Rc<dyn NativeArea>>, Option<WorkerDatabase>);

/// The runtime worker's native areas, in its order, and its database when `DB_NAME` is set. An unreachable or
/// refused database is an error, as it is for the worker.
fn runtime_areas(legacy: &Rc<RequestHooks>) -> Result<RuntimeAreas, String> {
    let sodium = Sodium::init().map_err(|e| format!("libsodium: {e}"))?;
    let database_config = database_config(|key| std::env::var(key).ok())?;
    let container = Rc::new(Container::new());
    let memory = Rc::new(MemoryHookStore::new());
    let hooks = WpHooksArea::new(container.clone(), memory);
    let container_area = ContainerArea::new("guide", container.clone())
        .port::<dyn HookStore>(HOOK_STORE, |object| Rc::new(PhpHookStore::new(object)))
        .stateful(HOOK_STORE)
        // The worker binds the app's configured services here; examples run with none.
        .bindings(Vec::new());
    let hook_api = hooks.api();
    let media = media_area(hook_api.clone(), &container);
    let container_area = PluginsArea::ports(UsersArea::ports(TaxonomyArea::ports(QueryArea::ports(
        PostsArea::ports(MetaArea::ports(media.ports(TextDiffArea::ports(
            PasswordArea::ports(SecretsArea::ports(container_area)),
        )))),
    ))));
    let next_wake = NextWake::new();
    let crypto = CryptoArea::new(hook_api.clone(), sodium);
    let password = password_area(hook_api.clone(), &container, sodium);
    let text_diff = text_diff_area(hook_api.clone(), &container);
    let mut areas: Vec<Rc<dyn NativeArea>> = vec![
        speedyspec_php_ext::twins_area(),
        Rc::new(container_area),
        Rc::new(hooks),
        Rc::new(RequestHooksArea(legacy.clone())),
        Rc::new(NextWakeArea(next_wake.clone())),
    ];
    let database = match database_config {
        Some(config) => {
            // A read-only database session, as the worker opens it for a connected installation (R3).
            let env: Vec<(String, String)> = std::env::vars().collect();
            let read_only = crate::database::database_read_only(&env);
            let (database, database_areas) =
                boot_database(config, read_only, &container, &hook_api, next_wake.clone(), |event: &str, message: &str| {
                    eprintln!("{event}: {message}")
                })
                .map_err(|failure| failure.event().1.to_string())?;
            areas.extend(database_areas);
            Some(database)
        }
        None => None,
    };
    // Without a database, the rewrite API reads its options through PHP's get_option().
    if database.is_none() {
        areas.push(Rc::new(crate::ports::rewrite_area(
            &container, &hook_api, None,
        )));
    }
    // The Secrets API: its storage and keyring from the environment, over the options when there is a database. The
    // runner has no site directory, so without SPEEDYSPEC_SECRETS_KEY its keyring is unavailable (every call fails as
    // secrets_unavailable), as a worker's is. What the worker logs goes to stderr.
    let secrets = crate::secrets::secrets_area(
        &|key| std::env::var(key).ok(),
        None,
        hook_api.clone(),
        container.clone(),
        database.as_ref(),
    )?;
    if let Some(path) = &secrets.generated {
        eprintln!("generated the Secrets API's master key at {}", path.display());
    }
    for why in &secrets.unavailable {
        eprintln!("the Secrets API is unavailable: {why}");
    }
    let secrets_api = secrets.api.clone();
    areas.push(Rc::new(secrets.area.with_log(|event, message| {
        eprintln!("{event}: {message}");
    })));
    // The text, content and transport ports: WordPress never runs in the runtime, so every worker declares them.
    areas.extend(crate::ports::text_areas(&container, &hook_api));
    // The admin route API: its PHP functions in every app, its routes served only by the admin API app, which the
    // runner is when its environment says so, as the worker reads its own. A page's `data_callback` gets a
    // `WP_REST_Request`: the REST adapter builds it, the admin area only asks.
    let admin = speedyspec_admin_php::AdminArea::new(
        container.clone(),
        Rc::new(speedyspec_rest_php::rest_request_object),
    );
    let env: Vec<(String, String)> = std::env::vars().collect();
    let serves_admin = speedyspec_admin_rest::serves_admin(&env);
    // The admin's origin allow list: a bad pattern refuses to boot, as it does the worker.
    let cors = speedyspec_admin::cors::CorsPolicy::from_env(&env)
        .map_err(|err| format!("{}: {err}", speedyspec_admin::cors::ADMIN_ORIGINS_ENV))?;
    let hosting = speedyspec_admin_php::AdminHosting::from_env(&env)
        .map_err(|err| format!("{}: {err}", speedyspec_admin::cors::ADMIN_ORIGINS_ENV))?;
    admin.set_hosting(if serves_admin {
        hosting.with_admin_base()
    } else {
        hosting
    });
    // The admin shell's routes, over ports resolved for each request: the database's options and metadata APIs, else
    // WordPress's own functions, as the worker builds them.
    let shell_options: Rc<dyn speedyspec_wp_options_contracts::Options> = match &database {
        Some(database) => database.options.clone(),
        None => Rc::new(speedyspec_admin_php::PhpOptions),
    };
    let shell_meta: Rc<dyn speedyspec_wp_meta_contracts::Metadata> = match &database {
        Some(database) => database.meta.clone(),
        None => Rc::new(speedyspec_admin_php::PhpMetadata),
    };
    let database_health: Rc<dyn speedyspec_admin_shell::DatabaseHealth> = match &database {
        Some(database) => Rc::new(crate::database::EngineHealth(database.registry.clone())),
        None => Rc::new(speedyspec_admin_php::PhpDatabaseHealth),
    };
    let shell_ports: speedyspec_admin_shell::PortsFactory = {
        let admin = admin.clone();
        // The `Identity` bound at the users key (the users area's `NativeIdentity`), else `user_can()` through PHP,
        // as the worker gives the shell.
        let identity: Rc<dyn speedyspec_operation_contracts::Identity> =
            Rc::new(speedyspec_wp_users_php::IdentityProxy::new(
                &container,
                Rc::new(speedyspec_operation_php::PhpIdentity::new()),
            ));
        let translation_files: Rc<dyn speedyspec_wp_i18n_contracts::TranslationFileReader> =
            Rc::new(speedyspec_wp_i18n_php::PhpFallbackReader::default());
        let (shell_options, shell_meta) = (shell_options.clone(), shell_meta.clone());
        Rc::new(move || {
            admin.shell_ports(
                identity.clone(),
                shell_options.clone(),
                shell_meta.clone(),
                translation_files.clone(),
                database_health.clone(),
                env!("CARGO_PKG_VERSION"),
            )
        })
    };
    // The People routes: users over the same identity, options and metadata; privacy over the posts API (none, without
    // a database: they answer 501 `posts` then), as the worker builds them.
    let users_ports: speedyspec_admin_users::UsersPortsFactory = {
        let admin = admin.clone();
        // The same identity as the shell's: the users key's, else `user_can()` through PHP.
        let identity: Rc<dyn speedyspec_operation_contracts::Identity> =
            Rc::new(speedyspec_wp_users_php::IdentityProxy::new(
                &container,
                Rc::new(speedyspec_operation_php::PhpIdentity::new()),
            ));
        let (options, meta) = (shell_options.clone(), shell_meta.clone());
        Rc::new(move || admin.users_ports(identity.clone(), options.clone(), meta.clone()))
    };
    let privacy_ports: speedyspec_admin_privacy::PrivacyPortsFactory = {
        let admin = admin.clone();
        // The same identity as the shell's: the users key's, else `user_can()` through PHP.
        let identity: Rc<dyn speedyspec_operation_contracts::Identity> =
            Rc::new(speedyspec_wp_users_php::IdentityProxy::new(
                &container,
                Rc::new(speedyspec_operation_php::PhpIdentity::new()),
            ));
        // The posts area is the database's: without one, the privacy routes that read a post answer 501 `posts`.
        let (posts, post_writes): (Option<Rc<dyn speedyspec_wp_posts_contracts::Posts>>, _) =
            match &database {
                Some(database) => (
                    Some(database.posts.clone()),
                    Some(database.post_writes.clone()),
                ),
                None => (None, None),
            };
        Rc::new(move || admin.privacy_ports(identity.clone(), posts.clone(), post_writes.clone()))
    };
    admin.add_registrar(speedyspec_admin_shell::shell_registrar(shell_ports.clone()));
    admin.add_registrar(speedyspec_admin_users::users_registrar(users_ports.clone()));
    admin.add_registrar(speedyspec_admin_privacy::privacy_registrar(
        privacy_ports.clone(),
    ));
    // Connected installations: the members routes and ports, in the admin API app only.
    crate::ports::serve_members(&admin, &env, database.as_ref(), secrets_api)?;
    let mut admin_operations = Vec::new();
    for operation in speedyspec_admin_shell::shell_operations(shell_ports.clone())
        .into_iter()
        .chain(speedyspec_admin_users::users_operations(users_ports))
        .chain(speedyspec_admin_privacy::privacy_operations(privacy_ports))
    {
        crate::admin_operations::bind_admin_operation(
            &container,
            operation.spec.name.as_str(),
            operation.route,
            Rc::new(speedyspec_admin_rest::PlainAsOperation(operation.handler)),
        );
        admin_operations.push(operation.spec);
    }
    // The extension routes (plugins, themes and their packages), over ports resolved for each request: only the admin
    // API app registers them. Their network options are the database's; without one, WordPress's own functions.
    if serves_admin {
        let network_options: Rc<dyn speedyspec_wp_options_contracts::NetworkOptions> =
            match &database {
                Some(database) => database.network_options.clone(),
                None => Rc::new(speedyspec_admin_php::PhpNetworkOptions),
            };
        let extension_ports: speedyspec_admin_extensions::ExtensionPortsFactory = {
            let admin = admin.clone();
            let identity: Rc<dyn speedyspec_operation_contracts::Identity> =
                Rc::new(speedyspec_operation_php::PhpIdentity::new());
            Rc::new(move || {
                admin.extension_ports(
                    identity.clone(),
                    shell_options.clone(),
                    network_options.clone(),
                    shell_meta.clone(),
                )
            })
        };
        admin.add_registrar(speedyspec_admin_extensions::extensions_registrar(
            extension_ports.clone(),
        ));
        admin.serve_extensions();
        for operation in speedyspec_admin_extensions::extensions_operations(extension_ports) {
            crate::admin_operations::bind_admin_operation(
                &container,
                operation.spec.name.as_str(),
                operation.route,
                Rc::new(speedyspec_admin_rest::PlainAsOperation(operation.handler)),
            );
            admin_operations.push(operation.spec);
        }
    }
    // The settings screens' routes, over the shell's ports and the settings areas' ports, resolved for each request.
    // Registered in every app, as the worker registers them: the transport serves `ss-admin-api/v1` only where
    // `serves_admin`, so elsewhere they change nothing.
    let settings_ports: speedyspec_admin_settings::SettingsPortsFactory = {
        let admin = admin.clone();
        let shell_ports = shell_ports.clone();
        let hooks: Rc<dyn speedyspec_wp_hooks_contracts::HookApi> = hook_api.clone();
        Rc::new(move || admin.settings_ports(shell_ports(), hooks.clone()))
    };
    admin.add_registrar(speedyspec_admin_settings::settings_registrar(
        settings_ports.clone(),
    ));
    for operation in speedyspec_admin_settings::settings_operations(settings_ports) {
        crate::admin_operations::bind_admin_operation(
            &container,
            operation.spec.name.as_str(),
            operation.route,
            Rc::new(speedyspec_admin_rest::PlainAsOperation(operation.handler)),
        );
        admin_operations.push(operation.spec);
    }
    // The settings screens' option rows read the native database; without one they stay unbound.
    if let Some(database) = &database {
        let rows: Rc<dyn speedyspec_wp_settings_contracts::OptionRows> = Rc::new(
            speedyspec_wp_settings::SqlOptionRows::new(database.wpdb.clone()),
        );
        container.bind_port::<dyn speedyspec_wp_settings_contracts::OptionRows>(
            speedyspec_wp_settings_contracts::keys::OPTION_ROWS,
            move |_, _| Ok(rows.clone()),
        );
    }
    // The gate's endpoints, in the admin API app only. The runner serves no HTTP, so the worker's preflight and probe
    // answers before PHP have nothing to answer here.
    // The live routes (`GET` and `POST /live`), in the admin API app only, their calls dispatched through the REST
    // service once `transport_areas` builds it, as the worker wires them.
    let rest_slot = crate::live::RestSlot::default();
    if serves_admin {
        admin.add_registrar(crate::live::live_registrar(
            &container,
            admin.routes(),
            // A live call's `params.site` may name `hub`, this installation's id when it is a hub.
            admin.hub_installation().map(|id| id.to_string()),
            rest_slot.clone(),
            cors.origins.clone(),
        ));
        admin.serve_gate(shell_ports.clone());
    }
    areas.extend(crate::ports::transport_areas(
        &container,
        admin.routes(),
        admin_operations,
        serves_admin,
        cors,
        admin.read_only_when(),
        &rest_slot,
    ));
    // The admin's session tokens, bound per request only while something binds `Authentication`.
    areas.push(Rc::new(crate::ports::SessionTokensArea::new(
        container.clone(),
        crate::ports::TokenSources::wordpress(),
    )));
    areas.push(Rc::new(admin));
    areas.push(Rc::new(crypto));
    areas.push(Rc::new(password));
    areas.push(Rc::new(text_diff));
    areas.push(Rc::new(media));
    // The settings API (`add_settings_section()` and the rest), its ports bound for the admin API's settings routes.
    let settings =
        speedyspec_wp_settings_php::SettingsArea::new(hook_api.clone(), container.clone());
    settings.bind_defaults();
    areas.push(Rc::new(settings));
    Ok((areas, database))
}

/// Prepares a fresh request for one example: its time limit, and on the WordPress side, WordPress's files, as the
/// compat recorder loads them, then the seam's setup file (the runtime side loads nothing: its port is native; it
/// only makes the users area's `muplugins_loaded` call, `wp_cookie_constants()`, which defines the cookie constants,
/// and creates `$wp_rewrite` as wp-settings.php does).
pub fn prepare(
    php: &Php,
    side: Side,
    manifest: &Manifest,
    example: &ManifestExample,
    users_area: bool,
) -> Result<(), String> {
    let mut code = format!("set_time_limit({});", manifest.timeout_seconds);
    if side == Side::WordPress && !example.load.is_empty() {
        let abspath = format!("{}/", manifest.wordpress_dir.display());
        code.push_str(&format!(
            " define('ABSPATH', {}); define('WPINC', 'wp-includes');",
            quote(&abspath)
        ));
        for file in &example.load {
            code.push_str(&format!(" require ABSPATH . {};", quote(file)));
        }
    }
    if side == Side::WordPress
        && let Some(setup) = &example.setup
    {
        code.push_str(&format!(
            " define('GUIDE_MULTISITE', {}); require {};",
            example.multisite,
            quote(&setup.display().to_string())
        ));
    }
    // The runtime side runs no wp-settings.php, so `muplugins_loaded` never fires and the users area's callback on it
    // (`SpeedySpec\WpUsers\Php\cookie_constants()`) never defines the cookie constants, which a worker always has.
    // Make that callback's single-site call, `wp_cookie_constants()`, so the sign-in natives (`wp_validate_auth_cookie()`
    // on `determine_current_user`) find them. Not the callback itself: it asks load.php's `is_multisite()`, which the
    // runtime side never loads (and it runs no multisite setup). Only when the users area is booted (it comes with the
    // database), and then unguarded, so an area that stops declaring `wp_cookie_constants()` fails loudly.
    if side == Side::Runtime && users_area {
        code.push_str(" wp_cookie_constants();");
    }
    // A worker's wp-settings.php creates `$wp_rewrite` once the options are loaded; the runtime side runs none, so
    // make the same call when the rewrite area declares `WP_Rewrite` and an options area answers `get_option()`.
    if side == Side::Runtime {
        code.push_str(
            " if (class_exists('WP_Rewrite', false) && function_exists('get_option')) { $GLOBALS['wp_rewrite'] = new WP_Rewrite(); }",
        );
    }
    php.eval("speedyspec://guide/setup", &code)
        .map(|_| ())
        .map_err(|e| format!("loading WordPress's files: {e}"))
}

/// A PHP single-quoted string literal.
pub fn quote(text: &str) -> String {
    format!("'{}'", text.replace('\\', "\\\\").replace('\'', "\\'"))
}
