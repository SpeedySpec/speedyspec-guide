<?php
// wp_set_password() hashes the new password and writes it with an empty activation key in one UPDATE, cleans the user's
// cache, then fires wp_set_password with the plaintext, the user's ID and the user as it was; it ends no sessions. A
// plugin's named callback reports the change (never the password). The example removes its callback and deletes the
// user afterwards.
require_once ABSPATH . 'wp-admin/includes/user.php';

function guide_print_password_set( $password, $user_id ) {
	echo "password set for $user_id\n";
}

$grace    = guide_user();
$password = wp_generate_password();
add_action( 'wp_set_password', 'guide_print_password_set', 10, 2 );
wp_set_password( $password, $grace );
remove_action( 'wp_set_password', 'guide_print_password_set', 10 );

$result = wp_check_password( $password, get_userdata( $grace )->user_pass, $grace );
wp_delete_user( $grace );
return $result;
