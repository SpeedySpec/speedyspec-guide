<?php
// wp_hash() with SHA-256: hash_hmac( 'sha256', $data, wp_salt( $scheme ) ), 64 hex characters. An algorithm
// hash_hmac_algos() doesn't list, compared strictly, throws an InvalidArgumentException, so 'SHA256' fails. The example
// prints lengths, a comparison and the exception's class, never a hash or a salt.
// WordPress side only: the runner's bare runtime loads no translations, and wp_salt() translates its default phrase.
$hash = wp_hash( 'guide', 'nonce', 'sha256' );
try {
	wp_hash( 'guide', 'nonce', 'SHA256' );
	$unsupported = 'accepted';
} catch ( InvalidArgumentException $e ) {
	$unsupported = get_class( $e );
}
return array(
	strlen( $hash ),
	hash_equals( hash_hmac( 'sha256', 'guide', wp_salt( 'nonce' ) ), $hash ),
	$unsupported,
);
