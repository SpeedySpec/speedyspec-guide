<?php
// Checks an Ajax request's nonce (the field named, else _ajax_nonce, else _wpnonce): 1 or 2 when valid; false when
// told not to stop, otherwise a -1 response that ends the request (403 for Ajax requests). The example removes the
// request field afterwards.
$_REQUEST['_ajax_nonce'] = wp_create_nonce( 'fetch' );
$ok = check_ajax_referer( 'fetch' );
$_REQUEST['_ajax_nonce'] = 'bad';
$result = array( $ok, check_ajax_referer( 'fetch', false, false ) );
unset( $_REQUEST['_ajax_nonce'] );
return $result;
