<?php
// set_secret() checks its arguments as a typed PHP function does, before it checks a capability or reaches storage,
// so nothing is written. Neither message repeats a value. A secret is one string: store each field of a structured
// credential under its own name.
$messages = array();
try {
	SpeedySpec\Secrets\set_secret( 'acme.api-key' );
} catch ( ArgumentCountError $e ) {
	$messages[] = $e->getMessage();
}
try {
	SpeedySpec\Secrets\set_secret( 'acme.smtp', array( 'user' => 'mailer', 'pass' => 'example-only' ) );
} catch ( TypeError $e ) {
	$messages[] = $e->getMessage();
}
return $messages;
