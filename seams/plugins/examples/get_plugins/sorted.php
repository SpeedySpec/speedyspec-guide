<?php
// Plugins are listed by their main file relative to the plugins folder, sorted by name without regard to case.
// A worker has no plugin folders yet, so this example names them when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
foreach ( array( 'zeta/zeta.php' => 'Zeta', 'alpha/alpha.php' => 'alpha', 'beta/beta.php' => 'Beta 10', 'gamma/gamma.php' => 'Beta 2' ) as $guide_file => $guide_name ) {
	mkdir( WP_PLUGIN_DIR . '/guide-' . dirname( $guide_file ), 0777, true );
	file_put_contents( WP_PLUGIN_DIR . '/guide-' . $guide_file, "<?php\n/*\n * Plugin Name: $guide_name\n */" );
}
$listed = array();
foreach ( get_plugins() as $guide_file => $guide_data ) {
	if ( str_starts_with( $guide_file, 'guide-' ) ) {
		$listed[ $guide_file ] = $guide_data['Name'];
	}
}
foreach ( array( 'zeta/zeta.php', 'alpha/alpha.php', 'beta/beta.php', 'gamma/gamma.php' ) as $guide_file ) {
	unlink( WP_PLUGIN_DIR . '/guide-' . $guide_file );
	rmdir( WP_PLUGIN_DIR . '/guide-' . dirname( $guide_file ) );
}
@rmdir( WP_PLUGIN_DIR );
return $listed;
