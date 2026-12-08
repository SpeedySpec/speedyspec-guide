<?php
// Checks the nonce in $_REQUEST['_wpnonce'] for an action: 1 or 2 by its age when valid; otherwise the are-you-sure
// page ends the request. check_admin_referer fires either way; a plugin's named callback reports the action and the
// result. A named wp_die handler throws instead of ending the request, so the example can show the refusal's message
// and response code. It removes its callbacks and the request field afterwards.
// WordPress side only: the runner's bare runtime has no translation functions, and the nonce reaches wp_salt(), which
// translates its default phrase.
function guide_report_admin_referer( $action, $result ) {
	echo "$action: ", var_export( $result, true ), "\n";
}

function guide_admin_referer_stop( $message, $title = '', $args = array() ) {
	$text = is_wp_error( $message ) ? $message->get_error_message() : (string) $message;
	throw new RuntimeException( $text, (int) ( $args['response'] ?? 0 ) );
}

function guide_admin_referer_die_handler() {
	return 'guide_admin_referer_stop';
}

add_action( 'check_admin_referer', 'guide_report_admin_referer', 10, 2 );
add_filter( 'wp_die_handler', 'guide_admin_referer_die_handler', PHP_INT_MAX );
$_REQUEST['_wpnonce'] = wp_create_nonce( 'save' );
$valid = check_admin_referer( 'save' );
$_REQUEST['_wpnonce'] = 'not-a-nonce';
try {
	check_admin_referer( 'save' );
	$refused = 'did not stop';
} catch ( RuntimeException $e ) {
	$refused = array( $e->getMessage(), $e->getCode() );
}
remove_filter( 'wp_die_handler', 'guide_admin_referer_die_handler', PHP_INT_MAX );
remove_action( 'check_admin_referer', 'guide_report_admin_referer', 10 );
unset( $_REQUEST['_wpnonce'] );
return array( $valid, $refused );
