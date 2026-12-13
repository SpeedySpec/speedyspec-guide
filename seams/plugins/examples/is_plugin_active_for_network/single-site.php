<?php
// On a site that is not a network the answer is false, whatever the plugin; the site's own list is not read.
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

function guide_active_plugins() {
	return array( 'guide-state/guide-state.php' );
}
add_filter( 'pre_option_active_plugins', 'guide_active_plugins' );
return is_plugin_active_for_network( 'guide-state/guide-state.php' );
