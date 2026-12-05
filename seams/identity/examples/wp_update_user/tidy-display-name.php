<?php
// wp_update_user() merges the changes into the stored user and saves it through wp_insert_user(), so the plugin's named
// pre_user_display_name callback tidies the new display name too. A changed email sends the email-change notice; the
// plugin's named pre_wp_mail callback answers true, so nothing is mailed (the guide's setup prints the notice instead).
// The example removes both callbacks and deletes the user afterwards.
require_once ABSPATH . 'wp-admin/includes/user.php';

function guide_tidy_display_name( $display_name ) {
	return trim( preg_replace( '/\s+/u', ' ', $display_name ) );
}

function guide_mail_nothing( $short_circuit, $atts ) {
	return true;
}

$user_id = wp_insert_user(
	array(
		'user_login' => 'grace',
		'user_email' => 'grace@example.org',
		'user_pass'  => wp_generate_password(),
	)
);

add_filter( 'pre_user_display_name', 'guide_tidy_display_name' );
add_filter( 'pre_wp_mail', 'guide_mail_nothing', 10, 2 );
$updated = wp_update_user(
	array(
		'ID'           => $user_id,
		'display_name' => ' Grace   Hopper ',
		'user_email'   => 'hopper@example.org',
	)
);
remove_filter( 'pre_wp_mail', 'guide_mail_nothing', 10 );
remove_filter( 'pre_user_display_name', 'guide_tidy_display_name' );

$user   = get_userdata( $user_id );
$result = array( $updated === $user_id, $user->display_name, $user->user_email );
wp_delete_user( $user_id );
return $result;
