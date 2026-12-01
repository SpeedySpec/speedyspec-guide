<?php
// The query's own Loop, without the database: have_posts() is true while posts remain; at the end it fires loop_end
// with the query and rewinds, so a second pass starts over. A query that ran with no posts fires loop_no_results.
function guide_count_loop_end( $query ) {
	$query->guide_loop_ends = ( $query->guide_loop_ends ?? 0 ) + 1;
}
add_action( 'loop_end', 'guide_count_loop_end' );

$q             = new WP_Query();
$q->posts      = array( (object) array( 'ID' => 7 ), (object) array( 'ID' => 9 ) );
$q->post_count = 2;
$seen          = array();
while ( $q->have_posts() ) {
	$seen[] = $q->next_post()->ID;
}
$after_first = array( $q->current_post, $q->guide_loop_ends ?? 0 );
$again       = $q->have_posts();
remove_action( 'loop_end', 'guide_count_loop_end' );
return array( $seen, $after_first, $again );
