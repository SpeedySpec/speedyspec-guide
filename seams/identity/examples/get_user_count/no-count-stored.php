<?php
// get_user_count() reads the user_count option that wp_update_user_counts() keeps, and answers -1 when no count is
// stored. wp_is_large_user_count() passes the count to its filter; a plugin's named callback here calls a site large
// from 1,000 users rather than 10,000. The example sets the stored count aside first, and puts it back and removes its
// callback afterwards.
function guide_large_from_one_thousand( $is_large, $count ) {
	return $count >= 1000;
}

$stored = get_option( 'user_count' );
delete_option( 'user_count' );
add_filter( 'wp_is_large_user_count', 'guide_large_from_one_thousand', 10, 2 );
$result = array( get_user_count(), wp_is_large_user_count() );
remove_filter( 'wp_is_large_user_count', 'guide_large_from_one_thousand', 10 );
if ( false !== $stored ) {
	update_option( 'user_count', $stored );
}
return $result;
