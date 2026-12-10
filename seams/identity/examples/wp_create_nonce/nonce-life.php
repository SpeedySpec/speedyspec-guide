<?php
// A plugin shortens nonces to an hour with a named nonce_life callback: the tick is then half an hour long. A nonce
// made for an action verifies as 1 for that action in the same tick, and is false for another action. The example
// prints lengths and verify results, never a nonce, and removes its callback afterwards.
// WordPress side only: the runner's bare runtime loads no translations, and wp_salt() translates its default phrase.
function guide_nonce_life( $life, $action ) {
	return HOUR_IN_SECONDS;
}

add_filter( 'nonce_life', 'guide_nonce_life', 10, 2 );
$nonce  = wp_create_nonce( 'guide-save' );
$result = array(
	strlen( $nonce ),
	wp_nonce_tick( 'guide-save' ) == ceil( time() / ( HOUR_IN_SECONDS / 2 ) ),
	wp_verify_nonce( $nonce, 'guide-save' ),
	wp_verify_nonce( $nonce, 'guide-delete' ),
);
remove_filter( 'nonce_life', 'guide_nonce_life', 10 );
return $result;
