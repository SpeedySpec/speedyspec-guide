<?php
// A nonce for an action, tied to the current user, their session token and the tick: ten characters.
// WordPress side only: the runner's bare runtime has no translation functions, and the nonce reaches wp_salt(), which
// translates its default phrase.
$a = wp_create_nonce( 'save' );
return array( strlen( $a ), $a === wp_create_nonce( 'save' ), $a === wp_create_nonce( 'other' ) );
