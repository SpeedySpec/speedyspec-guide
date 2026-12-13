<?php
// Forgets the cached plugins list, so the next get_plugins() reads the folder again.
// A worker has no plugin folders yet, so this example names them when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
$folder = WP_PLUGIN_DIR . '/guide-state';
mkdir( $folder, 0777, true );
file_put_contents( $folder . '/guide-state.php', "<?php\n/*\n * Plugin Name: Guide State\n */" );
// A worker starts no object cache of its own for PHP's cache functions; WordPress's wp-settings.php does.
wp_cache_init();
get_plugins();
$cached = is_array( wp_cache_get( 'plugins', 'plugins' ) );
wp_clean_plugins_cache( false );
$cleared = wp_cache_get( 'plugins', 'plugins' );
unlink( $folder . '/guide-state.php' );
rmdir( $folder );
@rmdir( WP_PLUGIN_DIR );
return array( $cached, $cleared );
