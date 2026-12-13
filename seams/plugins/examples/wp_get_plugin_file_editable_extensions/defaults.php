<?php
// The extensions the plugin file editor lets a user edit: WordPress's own list, which the editable_extensions filter changes.
// A worker has no plugin folders yet, so this example names them when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
function guide_add_extension( $types ) {
	$types[] = 'guide';
	return $types;
}
$default = wp_get_plugin_file_editable_extensions( 'guide-state/guide-state.php' );
add_filter( 'editable_extensions', 'guide_add_extension' );
$filtered = wp_get_plugin_file_editable_extensions( 'guide-state/guide-state.php' );
return array( count( $default ), in_array( 'php', $default, true ), in_array( 'guide', $default, true ), in_array( 'guide', $filtered, true ) );
