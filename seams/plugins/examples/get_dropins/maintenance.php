<?php
// A drop-in is a file WordPress knows by name in the content folder, such as maintenance.php; other files are not listed.
// A worker has no content folder yet, so this example names it when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
// A site's WordPress files declare is_multisite(); a worker that has loaded none of them does not.
if ( ! function_exists( 'is_multisite' ) ) {
	function is_multisite() {
		return false;
	}
}
$guide_made = ! is_dir( WP_CONTENT_DIR );
if ( $guide_made ) {
	mkdir( WP_CONTENT_DIR, 0777, true );
}
file_put_contents( WP_CONTENT_DIR . '/maintenance.php', "<?php\n/*\n * Plugin Name: Guide Maintenance\n */" );
file_put_contents( WP_CONTENT_DIR . '/guide-other.php', '<?php' );
$found = get_dropins();
unlink( WP_CONTENT_DIR . '/maintenance.php' );
unlink( WP_CONTENT_DIR . '/guide-other.php' );
if ( $guide_made ) {
	rmdir( WP_CONTENT_DIR );
}
$names = array();
foreach ( $found as $guide_file => $guide_data ) {
	$names[ $guide_file ] = $guide_data['Name'];
}
return $names;
