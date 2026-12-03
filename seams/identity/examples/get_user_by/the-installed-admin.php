<?php
// get_user_by() finds a user by 'id' (or 'ID'), 'slug', 'email' or 'login' and gives a WP_User, or false. The id
// must be numeric; the slug and email are only trimmed; any other field name, 'Id' among them, finds nothing. The
// row in $user->data keeps every column a string, while $user->ID is an int.
$admin = get_user_by( 'email', 'admin@example.org' );
return array(
	get_class( $admin ),
	$admin->ID,
	$admin->data->ID,
	$admin->user_login,
	get_user_by( 'id', '1' )->display_name,
	get_user_by( 'ID', 1 )->user_email,
	get_user_by( 'slug', ' admin ' )->ID,
	get_user_by( 'Id', 1 ),
	get_user_by( 'id', 'one' ),
	get_user_by( 'email', 'nobody@example.org' ),
);
