<?php
// A plugin is active when its main file is in the active_plugins option; the check is strict, so the path must match exactly.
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
return array(
	is_plugin_active( 'guide-state/guide-state.php' ),
	is_plugin_active( 'guide-state/Guide-State.php' ),
	is_plugin_active( 'guide-other/guide-other.php' ),
);
