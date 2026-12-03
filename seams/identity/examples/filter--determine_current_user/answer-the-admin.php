<?php
// An authentication plugin tells WordPress who is making the request with the determine_current_user filter: it gets
// the ID found so far (false when nobody is) and answers a user ID. Here it answers the installed admin. WordPress asks
// once, the first time the current user is read, so the example forgets the current user to make it ask again, and
// puts everything back afterwards.
function guide_determine_admin( $user_id ) {
	$admin = get_user_by( 'login', 'admin' );
	return $admin ? $admin->ID : $user_id;
}
$signed_in = get_current_user_id();
wp_set_current_user( 0 );
unset( $GLOBALS['current_user'] );
add_filter( 'determine_current_user', 'guide_determine_admin', 30 );
$result = array( wp_get_current_user()->user_login, is_user_logged_in(), current_user_can( 'manage_options' ) );
remove_filter( 'determine_current_user', 'guide_determine_admin', 30 );
wp_set_current_user( $signed_in );
return $result;
