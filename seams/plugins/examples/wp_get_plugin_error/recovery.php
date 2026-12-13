<?php
// The error that paused a plugin, found by its folder; false when the plugin is not paused.
// A worker has no plugin folders yet, so this example names them when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
$GLOBALS['_paused_plugins'] = array( 'guide-state' => array( 'type' => 'E_ERROR', 'message' => 'Boom' ) );
$errors = array( wp_get_plugin_error( 'guide-state/guide-state.php' ), wp_get_plugin_error( 'guide-other/guide-other.php' ) );
unset( $GLOBALS['_paused_plugins'] );
return $errors;
