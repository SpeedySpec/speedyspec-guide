//! The runner's copies of files private to speedyspec-server's binaries must stay as upstream wrote them, so a re-pin
//! that changes one fails here instead of drifting silently.

use std::fs;
use std::path::Path;

/// `runner/src/scheduling.rs` is the runtime's `scheduling.rs` after a five-line header naming it a copy.
#[test]
fn scheduling_matches_the_runtime() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let copy = fs::read_to_string(root.join("src/scheduling.rs")).unwrap();
    let upstream =
        fs::read_to_string(root.join("server/crates/speedyspec-php-runtime/src/scheduling.rs")).unwrap();
    let header: Vec<&str> = copy.lines().take(5).collect();
    assert!(
        header[0].starts_with("//! A copy of speedyspec-php-runtime's `scheduling.rs`")
            && header[3] == "//! Upstream's description follows.",
        "the copy's header changed: {header:?}"
    );
    let body: String = copy.split_inclusive('\n').skip(5).collect();
    assert_eq!(
        body, upstream,
        "runner/src/scheduling.rs no longer matches the pinned runtime's; copy it again"
    );
}

/// `runner/src/ports.rs` is the runtime's `ports.rs` after a five-line header naming it a copy.
#[test]
fn ports_match_the_runtime() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let copy = fs::read_to_string(root.join("src/ports.rs")).unwrap();
    let upstream =
        fs::read_to_string(root.join("server/crates/speedyspec-php-runtime/src/ports.rs")).unwrap();
    let header: Vec<&str> = copy.lines().take(5).collect();
    assert!(
        header[0].starts_with("//! A copy of speedyspec-php-runtime's `ports.rs`")
            && header[3] == "//! Upstream's description follows.",
        "the copy's header changed: {header:?}"
    );
    let body: String = copy.split_inclusive('\n').skip(5).collect();
    assert_eq!(
        body, upstream,
        "runner/src/ports.rs no longer matches the pinned runtime's; copy it again"
    );
}

/// `runner/src/secrets.rs` is the runtime's `secrets.rs` after a five-line header naming it a copy.
#[test]
fn secrets_match_the_runtime() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let copy = fs::read_to_string(root.join("src/secrets.rs")).unwrap();
    let upstream =
        fs::read_to_string(root.join("server/crates/speedyspec-php-runtime/src/secrets.rs")).unwrap();
    let header: Vec<&str> = copy.lines().take(5).collect();
    assert!(
        header[0].starts_with("//! A copy of speedyspec-php-runtime's `secrets.rs`")
            && header[3] == "//! Upstream's description follows.",
        "the copy's header changed: {header:?}"
    );
    let body: String = copy.split_inclusive('\n').skip(5).collect();
    assert_eq!(
        body, upstream,
        "runner/src/secrets.rs no longer matches the pinned runtime's; copy it again"
    );
}

/// `runner/src/admin_operations.rs` is the runtime's `admin_operations.rs` after a five-line header naming it a copy.
#[test]
fn admin_operations_match_the_runtime() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let copy = fs::read_to_string(root.join("src/admin_operations.rs")).unwrap();
    let upstream = fs::read_to_string(
        root.join("server/crates/speedyspec-php-runtime/src/admin_operations.rs"),
    )
    .unwrap();
    let header: Vec<&str> = copy.lines().take(5).collect();
    assert!(
        header[0].starts_with("//! A copy of speedyspec-php-runtime's `admin_operations.rs`")
            && header[3] == "//! Upstream's description follows.",
        "the copy's header changed: {header:?}"
    );
    let body: String = copy.split_inclusive('\n').skip(5).collect();
    assert_eq!(
        body, upstream,
        "runner/src/admin_operations.rs no longer matches the pinned runtime's; copy it again"
    );
}

/// `runner/src/members_secrets.rs` is the runtime's `members_secrets.rs` after a five-line header naming it a copy.
#[test]
fn members_secrets_matches_the_runtime() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let copy = fs::read_to_string(root.join("src/members_secrets.rs")).unwrap();
    let upstream =
        fs::read_to_string(root.join("server/crates/speedyspec-php-runtime/src/members_secrets.rs")).unwrap();
    let header: Vec<&str> = copy.lines().take(5).collect();
    assert!(
        header[0].starts_with("//! A copy of speedyspec-php-runtime's `members_secrets.rs`")
            && header[3] == "//! Upstream's description follows.",
        "the copy's header changed: {header:?}"
    );
    let body: String = copy.split_inclusive('\n').skip(5).collect();
    assert_eq!(
        body, upstream,
        "runner/src/members_secrets.rs no longer matches the pinned runtime's; copy it again"
    );
}

/// `runner/src/live.rs` is the runtime's `live.rs` after a five-line header naming it a copy.
#[test]
fn live_matches_the_runtime() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let copy = fs::read_to_string(root.join("src/live.rs")).unwrap();
    let upstream =
        fs::read_to_string(root.join("server/crates/speedyspec-php-runtime/src/live.rs")).unwrap();
    let header: Vec<&str> = copy.lines().take(5).collect();
    assert!(
        header[0].starts_with("//! A copy of speedyspec-php-runtime's `live.rs`")
            && header[3] == "//! Upstream's description follows.",
        "the copy's header changed: {header:?}"
    );
    let body: String = copy.split_inclusive('\n').skip(5).collect();
    assert_eq!(
        body, upstream,
        "runner/src/live.rs no longer matches the pinned runtime's; copy it again"
    );
}
