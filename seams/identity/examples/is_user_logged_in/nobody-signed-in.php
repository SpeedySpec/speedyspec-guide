<?php
// With nobody signed in, the current user is an empty WP_User (ID 0), so is_user_logged_in() is false. The example
// signs out first and puts back whoever was signed in afterwards.
$signed_in = get_current_user_id();
wp_set_current_user( 0 );
$result = array( is_user_logged_in(), wp_get_current_user()->exists() );
wp_set_current_user( $signed_in );
return $result;
