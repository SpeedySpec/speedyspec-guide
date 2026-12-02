<?php
// A plugin maps its own capability with the map_meta_cap filter, which runs once at the end of every call: here
// guide_publish_report needs publish_posts. A capability with no rule maps to itself. edit_user for oneself needs
// nothing, but only when the user id is an int: map_meta_cap() compares it strictly with (int) $args[0].
function guide_map_report_cap( $caps, $cap ) {
	if ( 'guide_publish_report' === $cap ) {
		return array( 'publish_posts' );
	}
	return $caps;
}
add_filter( 'map_meta_cap', 'guide_map_report_cap', 10, 2 );
$result = array(
	map_meta_cap( 'guide_publish_report', 1 ),
	map_meta_cap( 'manage_options', 1 ),
	map_meta_cap( 'edit_user', 5, 5 ),
	map_meta_cap( 'edit_user', '5', 5 ),
);
remove_filter( 'map_meta_cap', 'guide_map_report_cap', 10 );
return $result;
