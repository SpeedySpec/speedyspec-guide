<?php
// A nested meta query, the same SQL on WordPress and the runtime: an OR group inside an AND, a NUMERIC cast, a join
// per clause (mt1, mt2), every one a LEFT JOIN because the query has an OR, and NOT EXISTS joining on its key. The
// get_meta_sql filter sees the SQL before it is returned.
function guide_meta_sql_mark( $sql ) {
	$sql['where'] .= ' /* guide */';
	return $sql;
}
add_filter( 'get_meta_sql', 'guide_meta_sql_mark' );

global $wpdb;
// wp-settings.php sets the table prefix; the runtime side runs no wp-settings.php, so the example sets it there.
if ( '' === $wpdb->prefix ) {
	$wpdb->set_prefix( 'wp_' );
}
$sql = get_meta_sql(
	array(
		'relation' => 'AND',
		array( 'key' => 'color', 'value' => 'red' ),
		array(
			'relation' => 'OR',
			array( 'key' => 'size', 'value' => 3, 'compare' => '>', 'type' => 'NUMERIC' ),
			array( 'key' => 'size', 'compare' => 'NOT EXISTS' ),
		),
	),
	'post',
	$wpdb->posts,
	'ID'
);
remove_filter( 'get_meta_sql', 'guide_meta_sql_mark' );

// The table prefix differs between the two sides, so it is shown as <prefix>.
function guide_meta_sql_flat( $text ) {
	return trim( preg_replace( '/\s+/', ' ', str_replace( $GLOBALS['wpdb']->prefix, '<prefix>', $text ) ) );
}
return array( guide_meta_sql_flat( $sql['join'] ), guide_meta_sql_flat( $sql['where'] ) );
