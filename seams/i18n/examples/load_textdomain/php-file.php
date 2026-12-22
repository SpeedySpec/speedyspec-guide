<?php
// load_textdomain() prefers the PHP translation file (.l10n.php) beside the .mo it is given, and records the domain's
// folder in the text domain registry. Passing the locale keeps determine_locale() out of it.
// wp-settings.php creates the registry; outside a full WordPress request, create it the same way.
if ( ! isset( $GLOBALS['wp_textdomain_registry'] ) ) {
	$GLOBALS['wp_textdomain_registry'] = new WP_Textdomain_Registry();
}
$dir = sys_get_temp_dir() . '/guide-load-textdomain';
mkdir( $dir );
file_put_contents( "$dir/guide-fr_FR.l10n.php", '<?php return ' . var_export( array( 'messages' => array( 'Hello' => 'Salut' ) ), true ) . ';' );

$loaded = load_textdomain( 'guide', "$dir/guide-fr_FR.mo", 'fr_FR' );
$result = array(
	$loaded,
	is_textdomain_loaded( 'guide' ),
	get_translations_for_domain( 'guide' )->translate( 'Hello' ),
	str_replace( $dir, 'DIR', (string) $GLOBALS['wp_textdomain_registry']->get( 'guide', 'fr_FR' ) ),
);

unload_textdomain( 'guide' );
unlink( "$dir/guide-fr_FR.l10n.php" );
rmdir( $dir );
return $result;
