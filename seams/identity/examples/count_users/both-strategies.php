<?php
// count_users() counts the site's users and each role's users with one SQL query by default ('time'), or by loading
// every user's capabilities into memory ('memory'). Both answer the same counts, in a different order: 'none' comes
// last from SQL and first from memory. The example deletes the users it added afterwards.
require_once ABSPATH . 'wp-admin/includes/user.php';

$guide_users = array( guide_user( 'grace' ), guide_user( 'alan', 'author' ), guide_user( 'bea', 'author' ) );
$result      = array( count_users(), count_users( 'memory' ) );
foreach ( $guide_users as $user_id ) {
	wp_delete_user( $user_id );
}
return $result;
