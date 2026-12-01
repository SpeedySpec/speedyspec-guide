<?php
// A Secret comes only from get_secret() or get_network_secret(). PHP can't construct one, the class is final, and it
// has no property that could hold the value: the plaintext stays in native memory until reveal() copies it.
use SpeedySpec\Secrets\Secret;

$class = new ReflectionClass( Secret::class );
try {
	new Secret();
	$made = 'constructed';
} catch ( Exception $e ) {
	$made = $e->getMessage();
}
return array( $class->isFinal(), count( $class->getProperties() ), $made );
