<?php
// A plugin that needs a newer PHP than the site runs answers a WP_Error; one whose requirements are met answers true.
// A worker has no plugin folders yet, so this example names them when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
$folder = WP_PLUGIN_DIR . '/guide-state';
mkdir( $folder, 0777, true );
file_put_contents( $folder . '/guide-state.php', "<?php\n/*\n * Plugin Name: Guide State\n * Requires PHP: 99\n */" );
$error = validate_plugin_requirements( 'guide-state/guide-state.php' );
file_put_contents( $folder . '/guide-state.php', "<?php\n/*\n * Plugin Name: Guide State\n */" );
$met = validate_plugin_requirements( 'guide-state/guide-state.php' );
unlink( $folder . '/guide-state.php' );
rmdir( $folder );
@rmdir( WP_PLUGIN_DIR );
return array( $error->get_error_code(), $met );
