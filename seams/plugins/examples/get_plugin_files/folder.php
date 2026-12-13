<?php
// A plugin's files: everything under its folder but the folders it excludes (node_modules, vendor and the like at the top).
// A worker has no plugin folders yet, so this example names them when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
$folder = WP_PLUGIN_DIR . '/guide-files';
mkdir( $folder . '/inc', 0777, true );
mkdir( $folder . '/vendor', 0777, true );
file_put_contents( $folder . '/guide-files.php', "<?php\n/*\n * Plugin Name: Guide Files\n */" );
file_put_contents( $folder . '/inc/helper.php', '<?php' );
file_put_contents( $folder . '/vendor/lib.php', '<?php' );
$files = get_plugin_files( 'guide-files/guide-files.php' );
unlink( $folder . '/guide-files.php' );
unlink( $folder . '/inc/helper.php' );
unlink( $folder . '/vendor/lib.php' );
rmdir( $folder . '/inc' );
rmdir( $folder . '/vendor' );
rmdir( $folder );
@rmdir( WP_PLUGIN_DIR );
sort( $files );
return $files;
