<?php
// Activating several plugins: each one that is valid is activated, and those that are not come back under plugins_invalid.
$result = activate_plugins( array( 'hello.php', 'guide-nope/guide-nope.php' ) );
$answer = array(
	$result->get_error_code(),
	array_keys( $result->get_error_data() ),
	$result->get_error_data()['guide-nope/guide-nope.php']->get_error_code(),
	is_plugin_active( 'hello.php' ),
);
// With every plugin valid, the answer is true.
return array( $answer, activate_plugins( 'hello.php' ) );
