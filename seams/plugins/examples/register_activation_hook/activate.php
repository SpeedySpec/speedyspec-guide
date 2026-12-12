<?php
// Hooks a callback to activate_{plugin basename}, which activate_plugin() fires.
// A worker has no plugins folder yet, so these examples name theirs when nothing has.
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', '/srv/site/wp-content/plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', '/srv/site/wp-content/mu-plugins' );
register_activation_hook( WP_PLUGIN_DIR . '/shop/shop.php', 'guide_on_activate' );
function guide_on_activate() { echo "activated\n"; }
do_action( 'activate_shop/shop.php' );
return has_action( 'activate_shop/shop.php', 'guide_on_activate' );
