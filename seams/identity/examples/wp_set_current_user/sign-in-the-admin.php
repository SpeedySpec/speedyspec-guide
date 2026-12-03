<?php
// A plugin acting for a user (a cron task or a CLI command, say) makes that user current, checks a capability, and
// signs out again when it is done. wp_set_current_user() answers the new current WP_User.
$signed_in = get_current_user_id();
wp_set_current_user( 0 );
$admin  = get_user_by( 'login', 'admin' );
$user   = wp_set_current_user( $admin->ID );
$result = array(
	$user->user_login,
	get_current_user_id() === $admin->ID,
	current_user_can( 'manage_options' ),
);
wp_set_current_user( 0 );
$result[] = current_user_can( 'manage_options' );
$result[] = get_current_user_id();
wp_set_current_user( $signed_in );
return $result;
