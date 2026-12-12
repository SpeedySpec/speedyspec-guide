<?php
// Deactivating takes the plugins out of active_plugins and fires their deactivation hooks, unless it is silent.
// A worker has no plugin folders yet, so this example names them when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
// A site's WordPress files declare is_multisite(); a worker that has loaded none of them does not.
if ( ! function_exists( 'is_multisite' ) ) {
	function is_multisite() {
		return false;
	}
}
// Nor is recovery mode loaded; the site is not in it.
if ( ! function_exists( 'wp_is_recovery_mode' ) ) {
	function wp_is_recovery_mode() {
		return false;
	}
}

// The list lives in $GLOBALS['guide_active'] instead of an options table: the first filter answers the read, the
// second takes the write and gives the old value back, so nothing reaches a database.
$GLOBALS['guide_active'] = array( 'payments/payments.php', 'shop/shop.php' );
$GLOBALS['guide_log']    = array();
function guide_read_active_plugins() {
	return $GLOBALS['guide_active'];
}
function guide_write_active_plugins( $value, $old_value ) {
	$GLOBALS['guide_active'] = $value;
	return $old_value;
}
function guide_log_deactivate_plugin( $plugin, $network_deactivating ) {
	$GLOBALS['guide_log'][] = array( 'deactivate_plugin', $plugin, $network_deactivating );
}
function guide_log_deactivate_this_plugin( $network_deactivating ) {
	$GLOBALS['guide_log'][] = array( 'deactivate_{plugin}', $network_deactivating );
}
function guide_log_deactivated_plugin( $plugin, $network_deactivating ) {
	$GLOBALS['guide_log'][] = array( 'deactivated_plugin', $plugin, $network_deactivating );
}
add_filter( 'pre_option_active_plugins', 'guide_read_active_plugins' );
add_filter( 'pre_update_option_active_plugins', 'guide_write_active_plugins', 10, 2 );
add_action( 'deactivate_plugin', 'guide_log_deactivate_plugin', 10, 2 );
add_action( 'deactivate_shop/shop.php', 'guide_log_deactivate_this_plugin' );
add_action( 'deactivated_plugin', 'guide_log_deactivated_plugin', 10, 2 );

deactivate_plugins( 'shop/shop.php' );
$after_one = $GLOBALS['guide_active'];
// A silent call fires no hook, and a plugin that is not active is skipped.
$GLOBALS['guide_log'][] = 'silent';
deactivate_plugins( array( 'payments/payments.php', 'guide-nope/guide-nope.php' ), true );

remove_filter( 'pre_option_active_plugins', 'guide_read_active_plugins' );
remove_filter( 'pre_update_option_active_plugins', 'guide_write_active_plugins', 10 );
remove_action( 'deactivate_plugin', 'guide_log_deactivate_plugin', 10 );
remove_action( 'deactivate_shop/shop.php', 'guide_log_deactivate_this_plugin' );
remove_action( 'deactivated_plugin', 'guide_log_deactivated_plugin', 10 );
return array( $after_one, $GLOBALS['guide_active'], $GLOBALS['guide_log'] );
