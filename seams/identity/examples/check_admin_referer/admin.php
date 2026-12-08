<?php
// Checks the nonce in $_REQUEST['_wpnonce'] for an action: 1 or 2 by its age when valid; otherwise the are-you-sure
// page ends the request. check_admin_referer fires either way; a plugin's named callback reports the action and the
// result. The example removes its callback and the request field afterwards.
function guide_report_admin_referer( $action, $result ) {
	echo "$action: ", var_export( $result, true ), "\n";
}

add_action( 'check_admin_referer', 'guide_report_admin_referer', 10, 2 );
$_REQUEST['_wpnonce'] = wp_create_nonce( 'save' );
$result = check_admin_referer( 'save' );
remove_action( 'check_admin_referer', 'guide_report_admin_referer', 10 );
unset( $_REQUEST['_wpnonce'] );
return $result;
