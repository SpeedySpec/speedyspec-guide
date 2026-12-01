<?php
// The value parameter is marked #[\SensitiveParameter]: a stack trace through set_secret() shows a
// SensitiveParameterValue in its place, never the secret, even with zend.exception_ignore_args off.
$params = ( new ReflectionFunction( 'SpeedySpec\Secrets\set_secret' ) )->getParameters();
return array(
	$params[0]->getName() => count( $params[0]->getAttributes( SensitiveParameter::class ) ),
	$params[1]->getName() => count( $params[1]->getAttributes( SensitiveParameter::class ) ),
);
