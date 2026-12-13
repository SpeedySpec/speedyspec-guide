<?php
// Plugins may read more header fields, named through the extra_plugin_headers filter.
// A worker has no plugin folders yet, so this example names them when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
function guide_extra_plugin_headers( $headers ) {
	$headers['License'] = 'License';
	return $headers;
}
add_filter( 'extra_plugin_headers', 'guide_extra_plugin_headers' );
$file = WP_PLUGIN_DIR . '/guide-extra/guide-extra.php';
mkdir( dirname( $file ), 0777, true );
file_put_contents( $file, "<?php\n/*\n * Plugin Name: Guide Extra\n * License: GPL-2.0-or-later\n */" );
$data = get_plugin_data( $file, false, false );
unlink( $file );
rmdir( dirname( $file ) );
@rmdir( WP_PLUGIN_DIR );
return $data['License'];
