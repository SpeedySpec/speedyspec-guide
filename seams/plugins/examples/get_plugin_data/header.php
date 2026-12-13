<?php
// Reads a plugin's header fields from its main file; with markup and translate off, the text is as written.
// A worker has no plugin folders yet, so this example names them when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
$file = WP_PLUGIN_DIR . '/guide-header/guide-header.php';
mkdir( dirname( $file ), 0777, true );
file_put_contents( $file, "<?php\n/*\n * Plugin Name: Guide Header\n * Version: 1.2\n * Author: Ann\n * Requires PHP: 7.4\n * Network: TRUE\n */" );
$data = get_plugin_data( $file, false, false );
unlink( $file );
rmdir( dirname( $file ) );
@rmdir( WP_PLUGIN_DIR );
return array( $data['Name'], $data['Version'], $data['Author'], $data['RequiresPHP'], $data['Network'], $data['Title'] );
