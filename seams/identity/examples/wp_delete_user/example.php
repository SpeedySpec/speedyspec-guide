<?php
// Deletes a user and their meta from the site, first moving their posts and links to the user to reassign to (or
// deleting the posts of types deleted with the user); on multisite it only removes them from the current site. The
// example deletes the post it added afterwards.
require_once ABSPATH . 'wp-admin/includes/user.php';

$user    = wp_insert_user( array( 'user_login' => 'grace', 'user_email' => 'grace@example.org', 'user_pass' => wp_generate_password() ) );
$post    = wp_insert_post( array( 'post_title' => 'By Grace', 'post_status' => 'publish', 'post_author' => $user ) );
$deleted = wp_delete_user( $user, 1 );
$result  = array( $deleted, get_userdata( $user ), (int) get_post_field( 'post_author', $post ) );
wp_delete_post( $post, true );
return $result;
