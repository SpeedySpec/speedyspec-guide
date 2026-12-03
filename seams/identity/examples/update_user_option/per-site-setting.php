<?php
// update_user_option() keeps a user's setting for the current site: it is user meta named with the site's table
// prefix (guide_ here), so each site of a network keeps its own. get_user_option() reads the site's value first,
// then an unprefixed one. The example deletes the option afterwards.
global $wpdb;
$saved  = update_user_option( 1, 'guide_report_view', 'compact' );
$result = array(
	is_int( $saved ),
	get_user_option( 'guide_report_view', 1 ),
	get_user_meta( 1, $wpdb->get_blog_prefix() . 'guide_report_view', true ),
	get_user_meta( 1, 'guide_report_view', true ),
	update_user_option( 1, 'guide_report_view', 'compact' ),
	update_user_option( 1, 'guide_report_view', 'detailed' ),
	get_user_option( 'guide_report_view', 1 ),
);
delete_user_option( 1, 'guide_report_view' );
$result[] = get_user_option( 'guide_report_view', 1 );
return $result;
