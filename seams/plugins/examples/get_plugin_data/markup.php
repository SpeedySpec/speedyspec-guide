<?php
// With markup on, the name and author link to their addresses, the description is texturized and the author's byline is appended.
// A worker has no plugin folders yet, so this example names them when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
$file = WP_PLUGIN_DIR . '/guide-markup/guide-markup.php';
mkdir( dirname( $file ), 0777, true );
file_put_contents( $file, "<?php\n/*\n * Plugin Name: Guide Markup\n * Plugin URI: https://example.org/markup\n * Description: Makes \"quotes\" curly.\n * Author: Ann\n * Author URI: https://example.org/ann\n */" );
$data = get_plugin_data( $file, true, false );
unlink( $file );
rmdir( dirname( $file ) );
@rmdir( WP_PLUGIN_DIR );
return array( $data['Title'], $data['Description'] );
