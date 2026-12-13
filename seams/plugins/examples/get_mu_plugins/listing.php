<?php
// Every .php file in the must-use folder is a plugin; a file with no Name takes its file name, and an index.php of 30 bytes or less is left out.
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
mkdir( WPMU_PLUGIN_DIR, 0777, true );
file_put_contents( WPMU_PLUGIN_DIR . '/guide-named.php', "<?php\n/*\n * Plugin Name: Guide Named\n * Version: 2.0\n */" );
file_put_contents( WPMU_PLUGIN_DIR . '/guide-bare.php', '<?php' );
file_put_contents( WPMU_PLUGIN_DIR . '/index.php', '<?php // Silence is golden.' );
$found = get_mu_plugins();
unlink( WPMU_PLUGIN_DIR . '/guide-named.php' );
unlink( WPMU_PLUGIN_DIR . '/guide-bare.php' );
unlink( WPMU_PLUGIN_DIR . '/index.php' );
rmdir( WPMU_PLUGIN_DIR );
$names = array();
foreach ( $found as $guide_file => $guide_data ) {
	$names[ $guide_file ] = $guide_data['Name'];
}
return $names;
