<?php
// wp_insert_user() runs each field through its pre_user_ filter before it stores the row. A plugin's named
// pre_user_display_name callback tidies the display name (trimmed, runs of whitespace collapsed to one space). The user
// gets a generated password, never a written one. The example removes its callback and deletes the user afterwards.
require_once ABSPATH . 'wp-admin/includes/user.php';

function guide_tidy_display_name( $display_name ) {
	return trim( preg_replace( '/\s+/u', ' ', $display_name ) );
}

add_filter( 'pre_user_display_name', 'guide_tidy_display_name' );
$user_id = wp_insert_user(
	array(
		'user_login'   => 'ada',
		'user_email'   => 'ada@example.org',
		'user_pass'    => wp_generate_password(),
		'display_name' => "  Ada \t Lovelace ",
		'role'         => 'author',
	)
);
remove_filter( 'pre_user_display_name', 'guide_tidy_display_name' );

$user   = get_userdata( $user_id );
$result = array( $user->display_name, $user->user_nicename, $user->roles );
wp_delete_user( $user_id );
return $result;
