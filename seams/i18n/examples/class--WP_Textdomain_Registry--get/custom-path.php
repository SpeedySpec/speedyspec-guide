<?php
// A domain's custom path (set by load_plugin_textdomain() and the other loaders) is where get() finds its
// translations when WP_LANG_DIR's plugins and themes folders have none; has() is true for a domain not looked up yet.
// wp-settings.php defines WP_LANG_DIR and creates the registry; outside a full WordPress request, do the same.
defined( 'WP_LANG_DIR' ) || define( 'WP_LANG_DIR', sys_get_temp_dir() . '/guide-registry-languages' );
if ( ! isset( $GLOBALS['wp_textdomain_registry'] ) ) {
	$GLOBALS['wp_textdomain_registry'] = new WP_Textdomain_Registry();
}
// The registry caches folder listings; a worker starts no object cache of its own for PHP's cache functions, as
// wp-settings.php does.
wp_cache_init();
$registry = $GLOBALS['wp_textdomain_registry'];
$dir      = sys_get_temp_dir() . '/guide-registry-custom';
mkdir( $dir );
touch( "$dir/guide-registry-fr_FR.mo" );

$before = $registry->has( 'guide-registry' );
$registry->set_custom_path( 'guide-registry', $dir );
$result = array(
	$before,
	str_replace( $dir, 'DIR', (string) $registry->get( 'guide-registry', 'fr_FR' ) ),
	$registry->get( 'guide-registry', 'de_DE' ) === $dir . '/',
);

wp_cache_delete( md5( "$dir/" ), 'translation_files' );
unlink( "$dir/guide-registry-fr_FR.mo" );
rmdir( $dir );
return $result;
