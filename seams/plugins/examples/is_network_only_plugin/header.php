<?php
// A plugin whose header says Network: true can only be activated across a network.
// A worker has no plugin folders yet, so this example names them when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
$folder = WP_PLUGIN_DIR . '/guide-state';
mkdir( $folder, 0777, true );
file_put_contents( $folder . '/guide-state.php', "<?php\n/*\n * Plugin Name: Guide State\n * Network: true\n */" );
$network_only = is_network_only_plugin( 'guide-state/guide-state.php' );
unlink( $folder . '/guide-state.php' );
rmdir( $folder );
@rmdir( WP_PLUGIN_DIR );
return $network_only;
