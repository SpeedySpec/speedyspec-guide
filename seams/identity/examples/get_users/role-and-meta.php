<?php
// get_users() with a role and a meta query: the editors whose guide_team meta is 'docs'. A plugin's named
// pre_get_users callback orders every user query by login, newest letter first, and its named pre_user_query callback
// leaves one login out of the built WHERE clause, through $wpdb->prepare(). The example removes both callbacks and
// deletes the users it added (their meta goes with them) afterwards.
require_once ABSPATH . 'wp-admin/includes/user.php';

function guide_order_users_by_login( $query ) {
	$query->set( 'orderby', 'login' );
	$query->set( 'order', 'DESC' );
}

function guide_leave_out_ada( $query ) {
	global $wpdb;
	$query->query_where .= $wpdb->prepare( " AND {$wpdb->users}.user_login <> %s", 'ada' );
}

$guide_users = array(
	guide_user( 'grace' ),
	guide_user( 'alan' ),
	guide_user( 'ada' ),
	guide_user( 'bea' ),
	guide_user( 'carl', 'author' ),
);
foreach ( array( 'grace', 'alan', 'ada', 'carl' ) as $login ) {
	update_user_meta( get_user_by( 'login', $login )->ID, 'guide_team', 'docs' );
}
update_user_meta( get_user_by( 'login', 'bea' )->ID, 'guide_team', 'sales' );

add_action( 'pre_get_users', 'guide_order_users_by_login' );
add_action( 'pre_user_query', 'guide_leave_out_ada' );
$result = get_users(
	array(
		'role'       => 'editor',
		'meta_query' => array(
			array(
				'key'   => 'guide_team',
				'value' => 'docs',
			),
		),
		'fields'     => 'user_login',
	)
);
remove_action( 'pre_user_query', 'guide_leave_out_ada' );
remove_action( 'pre_get_users', 'guide_order_users_by_login' );

foreach ( $guide_users as $user_id ) {
	wp_delete_user( $user_id );
}
return $result;
