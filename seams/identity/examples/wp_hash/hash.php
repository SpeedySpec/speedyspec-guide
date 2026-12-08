<?php
// An HMAC of data with a scheme's salt, MD5 by default. The example prints the hash's length and checks it against
// PHP's hash_hmac() over the same salt, never the hash itself.
$hash = wp_hash( 'data' );
return array( strlen( $hash ), hash_equals( hash_hmac( 'md5', 'data', wp_salt( 'auth' ) ), $hash ) );
