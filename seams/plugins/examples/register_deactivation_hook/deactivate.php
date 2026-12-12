<?php
// Hooks a callback to deactivate_{plugin basename}, which deactivate_plugins() fires.
// A worker has no plugins folder yet, so these examples name theirs when nothing has.
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', '/srv/site/wp-content/plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', '/srv/site/wp-content/mu-plugins' );
register_deactivation_hook( WP_PLUGIN_DIR . '/shop/shop.php', 'guide_on_deactivate' );
function guide_on_deactivate() { echo "deactivated\n"; }
do_action( 'deactivate_shop/shop.php' );
return has_action( 'deactivate_shop/shop.php', 'guide_on_deactivate' );
