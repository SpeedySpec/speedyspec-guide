<?php
// An installed plugin file, given relative to the plugins folder, is valid: the answer is 0.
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
$folder = WP_PLUGIN_DIR . '/guide-state';
mkdir( $folder, 0777, true );
file_put_contents( $folder . '/guide-state.php', "<?php\n/*\n * Plugin Name: Guide State\n */" );
$answer = validate_plugin( 'guide-state/guide-state.php' );
unlink( $folder . '/guide-state.php' );
rmdir( $folder );
@rmdir( WP_PLUGIN_DIR );
return $answer;
