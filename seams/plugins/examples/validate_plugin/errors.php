<?php
// A path outside the plugins folder, a file that does not exist and a file with no plugin header each answer a WP_Error naming the check that failed.
// A worker has no plugin folders yet, so this example names them when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
$folder = WP_PLUGIN_DIR . '/guide-state';
mkdir( $folder, 0777, true );
file_put_contents( $folder . '/guide-state.php', "<?php\n/*\n * Plugin Name: Guide State\n */" );
file_put_contents( $folder . '/guide-plain.php', '<?php' );
$codes = array(
	validate_plugin( '../guide-state/guide-state.php' )->get_error_code(),
	validate_plugin( 'guide-state/missing.php' )->get_error_code(),
	validate_plugin( 'guide-state/guide-plain.php' )->get_error_code(),
);
unlink( $folder . '/guide-plain.php' );
unlink( $folder . '/guide-state.php' );
rmdir( $folder );
@rmdir( WP_PLUGIN_DIR );
return $codes;
