<?php
// The secret for a scheme (auth, secure_auth, logged_in, nonce): its key and salt joined. Here they are the guide's
// wp-config.php constants. The example never prints a salt: only its length, and whether answers repeat or differ.
// WordPress side only: the runner's bare runtime has no translation functions, and wp_salt() translates its default
// phrase.
return array( strlen( wp_salt( 'nonce' ) ), wp_salt( 'nonce' ) === wp_salt( 'nonce' ), wp_salt( 'nonce' ) === wp_salt( 'auth' ) );
