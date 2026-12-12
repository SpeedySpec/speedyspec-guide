<?php
// A plugin that prints while it loads is activated, but the call answers a WP_Error holding what it printed.
$folder = WP_PLUGIN_DIR . '/guide-chatty';
mkdir( $folder, 0777, true );
file_put_contents( $folder . '/guide-chatty.php', "<?php\n/*\n * Plugin Name: Guide Chatty\n */\necho 'hello';\n" );

$result = activate_plugin( 'guide-chatty/guide-chatty.php' );
$answer = array(
	$result->get_error_code(),
	$result->get_error_message(),
	$result->get_error_data(),
	in_array( 'guide-chatty/guide-chatty.php', get_option( 'active_plugins' ), true ),
);
unlink( $folder . '/guide-chatty.php' );
rmdir( $folder );
return $answer;
