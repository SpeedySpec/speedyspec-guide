<?php
// With nobody signed in, get_current_user_id() is 0, an int. The example signs out first and puts back whoever was
// signed in afterwards.
$signed_in = get_current_user_id();
wp_set_current_user( 0 );
$result = get_current_user_id();
wp_set_current_user( $signed_in );
return $result;
