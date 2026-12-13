<?php
// A plugin that does not exist, or that needs a newer PHP than the site runs, is refused with a WP_Error, and nothing is activated.
$folder = WP_PLUGIN_DIR . '/guide-modern';
mkdir( $folder, 0777, true );
file_put_contents( $folder . '/guide-modern.php', "<?php\n/*\n * Plugin Name: Guide Modern\n * Requires PHP: 99\n */\n" );

$missing = activate_plugin( 'guide-nope/guide-nope.php' );
$unmet   = activate_plugin( 'guide-modern/guide-modern.php' );
$answer  = array(
	array( $missing->get_error_code(), $missing->get_error_message() ),
	$unmet->get_error_code(),
	get_option( 'active_plugins' ),
);
unlink( $folder . '/guide-modern.php' );
rmdir( $folder );
return $answer;
