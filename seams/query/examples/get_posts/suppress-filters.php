<?php
// get_posts() runs its query with suppress_filters on, so the posts_* filters are skipped: here a posts_where filter
// keeping only "Hello" applies only when the call turns suppress_filters off.
function guide_only_hello( $where ) {
	global $wpdb;
	return $where . " AND {$wpdb->posts}.post_title = 'Hello'";
}
wp_insert_post( array( 'post_title' => 'Hello', 'post_status' => 'publish' ) );
wp_insert_post( array( 'post_title' => 'World', 'post_status' => 'publish' ) );
add_filter( 'posts_where', 'guide_only_hello' );
$suppressed = wp_list_pluck( get_posts( array( 'orderby' => 'title', 'order' => 'ASC' ) ), 'post_title' );
$filtered   = wp_list_pluck( get_posts( array( 'suppress_filters' => false ) ), 'post_title' );
remove_filter( 'posts_where', 'guide_only_hello' );
return array( $suppressed, $filtered );
