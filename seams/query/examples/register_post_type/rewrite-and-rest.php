<?php
// A post type with its own permalink slug and REST route. A register_post_type_args callback sees the arguments
// before the object is built; this one moves the type's REST base, then is removed.
function guide_book_rest_base( $args, $post_type ) {
	if ( 'book' === $post_type ) {
		$args['rest_base'] = 'library';
	}
	return $args;
}
add_filter( 'register_post_type_args', 'guide_book_rest_base', 10, 2 );
$type = register_post_type(
	'book',
	array(
		'label'          => 'Books',
		'public'         => true,
		'rewrite'        => array( 'slug' => 'books', 'with_front' => false ),
		'show_in_rest'   => true,
		'rest_namespace' => 'shelf/v1',
	)
);
remove_filter( 'register_post_type_args', 'guide_book_rest_base', 10 );
return array(
	$type->rewrite['slug'],
	$type->rewrite['with_front'],
	$type->query_var,
	in_array( 'book', $GLOBALS['wp']->public_query_vars, true ),
	$type->rest_base,
	$type->rest_namespace,
	get_class( $type->get_rest_controller() ),
);
