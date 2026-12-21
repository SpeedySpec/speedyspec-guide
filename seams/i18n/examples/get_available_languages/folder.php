<?php
// The locales with a translation file in a folder: .mo files first, then .l10n.php files, each locale once, leaving out
// the admin, network and continents-cities files.
// wp-settings.php creates the registry; outside a full WordPress request, create it the same way.
if ( ! isset( $GLOBALS['wp_textdomain_registry'] ) ) {
	$GLOBALS['wp_textdomain_registry'] = new WP_Textdomain_Registry();
}
// The registry caches folder listings; a worker starts no object cache of its own for PHP's cache functions, as
// wp-settings.php does.
wp_cache_init();
$dir   = sys_get_temp_dir() . '/guide-available-languages';
$files = array( 'fr_FR.mo', 'admin-fr_FR.mo', 'continents-cities-fr_FR.mo', 'de_DE.l10n.php', 'fr_FR.l10n.php' );
mkdir( $dir );
foreach ( $files as $file ) {
	touch( "$dir/$file" );
}

$languages = get_available_languages( $dir );

// The registry caches a folder's listing for an hour; forget it along with the folder.
wp_cache_delete( md5( "$dir/" ), 'translation_files' );
foreach ( $files as $file ) {
	unlink( "$dir/$file" );
}
rmdir( $dir );
return $languages;
