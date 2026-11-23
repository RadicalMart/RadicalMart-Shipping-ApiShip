/*
 * @package     RadicalMart Shipping ApiShip Plugin
 * @subpackage  plg_radicalmart_shipping_apiship
 * @version     __DEPLOY_VERSION__
 * @author      RadicalMart Team - radicalmart.ru
 * @copyright   Copyright (c) 2026 RadicalMart. All rights reserved.
 * @license     GNU/GPL license: https://www.gnu.org/copyleft/gpl.html
 * @link        https://radicalmart.ru/
 */

"use strict";

import JoomlaAjax from "../utils/joomla-ajax.es6";
import MessagesService from "../utils/messages.es6";
import {ClassLoaderUtil} from "../utils/class-loader.es6";
import {ElementsUtil} from "../utils/elements.es6";
import {EventsUtil} from "../utils/events.es6";

class RadicalMartShippingApiShipFieldPoints {
	initialize = false;

	async initialization(el_container) {
		if (this.initialize) {
			return;
		}

		this.attribute = 'radicalmart-shipping-apiship-field-points';
		this.el_container = el_container;
		this.options = Joomla.getOptions(el_container.id);
		this.messages = new MessagesService({
			prefix: 'ApiShip',
			owner: this,
			error: ElementsUtil.getElementByAttribute(this.attribute, 'error', el_container),
			loading: ElementsUtil.getElementByAttribute(this.attribute, 'loading', el_container)
		});
		this.messages.clean();
		this.messages.loading();

		let options = Joomla.getOptions('plg_radicalmart_shipping_apiship.field.points');
		if (!this.options || !options?.controller) {
			this.messages.error(Joomla.Text._('PLG_RADICALMART_SHIPPING_APISHIP_ERROR_MAP_OPTIONS'));
			this.messages.loading(false);

			return;
		}

		try {
			this.ajax = new JoomlaAjax(options.controller);
			this.el_map = ElementsUtil.getElementByAttribute(this.attribute, 'map', el_container);
			this.el_panel = ElementsUtil.getElementByAttribute(this.attribute, 'panel', el_container);
			this.el_panel_items = ElementsUtil.getElementByAttribute(this.attribute, 'panel_items', el_container);
			this.rows = [];
			this.map = null;
			this.markers = this.options.markers;
			this.markerPreset = this.options.markerPreset;
			this.clusterPreset = this.options.clusterPreset;
			this.itemTemplate = this.options.itemTemplate || null;

			let value = this.options.value;
			this.current = (value && value.latitude && value.longitude)
				? {id: parseInt(value.id, 10), coordinates: [Number(value.longitude), Number(value.latitude)]}
				: null;

			ElementsUtil.getElementByAttribute(this.attribute, 'panel_close', el_container)
				.addEventListener('click', () => {
					this.closePanel();
				});

			await this.loadProvider();
			this.loadMap();
			await this.getPointsData();
			this.loadFilters();
			this.showPoints();

			this.initialize = true;
			EventsUtil.triggerCustomEvent('onRadicalMartShippingApiShipFieldPointsAfterInitialization',
				{instance: this}, el_container, this.constructor.name);
		} catch (error) {
			this.messages.error(error);
		} finally {
			this.messages.loading(false);
		}
	}

	async loadProvider() {
		await ymaps3.ready;
		ymaps3.import.registerCdn('https://cdn.jsdelivr.net/npm/{package}', [
			'@yandex/ymaps3-default-ui-theme@0.0',
			'@yandex/ymaps3-clusterer@0.0'
		]);

		this.ui = await ymaps3.import('@yandex/ymaps3-default-ui-theme');
		this.clustering = await ymaps3.import('@yandex/ymaps3-clusterer');
	}

	loadMap() {
		this.map = new ymaps3.YMap(this.el_map, {
			location: {
				center: (this.current) ? this.current.coordinates : [0, 0],
				zoom: (this.current) ? 15 : 0
			},
			behaviors: ['drag', 'scrollZoom', 'pinchZoom', 'dblClick', 'magnifier']
		});
		this.map.addChild(new ymaps3.YMapDefaultSchemeLayer());
		this.map.addChild(new ymaps3.YMapDefaultFeaturesLayer());

		this.el_map.addEventListener('wheel', (event) => {
			if (!event.ctrlKey) {
				event.stopPropagation();
			}
		}, {capture: true, passive: true});
		this.el_map.addEventListener('wheel', (event) => {
			if (event.ctrlKey) {
				event.preventDefault();
			}
		}, {passive: false});

		let controls = new ymaps3.YMapControls({position: 'right', orientation: 'vertical'});
		controls.addChild(new this.ui.YMapZoomControl({}));
		controls.addChild(new this.ui.YMapGeolocationControl({zoom: 10}));
		this.map.addChild(controls);

		let searchControls = new ymaps3.YMapControls({position: 'top left'});
		searchControls.addChild(new this.ui.YMapSearchControl({
			searchResult: (results) => {
				if (results.length > 0) {
					this.map.update({location: {center: results[0].geometry.coordinates, zoom: 15}});
				}
			}
		}));
		this.map.addChild(searchControls);

		this.clusterer = new this.clustering.YMapClusterer({
			method: this.clustering.clusterByGrid({gridSize: 64}),
			features: [],
			marker: (feature) => this.createMarker(feature),
			cluster: (coordinates, features) => this.createCluster(coordinates, features)
		});
		this.map.addChild(this.clusterer);

		let onUpdate = ({mapInAction}) => {
			if (!mapInAction && this.initialize) {
				this.showPoints();
			}
		};
		this.map.addChild(new ymaps3.YMapListener({
			onUpdate: onUpdate,
			onResize: onUpdate,
			onClick: () => this.closePanel()
		}));

		if (!this.current) {
			ymaps3.geolocation.getPosition().then(({coords}) => {
				if (!this.current) {
					this.map.update({location: {center: coords, zoom: 10}});
				}
			}).catch((error) => {
				this.messages.error(error);
			});
		}
	}

	createMarker(feature) {
		let point = feature.properties.point,
			active = this.current?.id === point.id,
			el_marker = document.createElement('div'),
			el_image = document.createElement('img');

		el_marker.className = 'apiship-map-marker';
		el_marker.title = point.title;
		el_marker.style.transform = 'translate(' + this.markerPreset.offset[0] + 'px, '
			+ this.markerPreset.offset[1] + 'px)';
		el_image.src = (active) ? this.markers.active : point.marker;
		el_image.alt = point.title;
		el_image.width = this.markerPreset.size[0];
		el_image.height = this.markerPreset.size[1];
		el_image.draggable = false;
		el_marker.appendChild(el_image);
		el_marker.addEventListener('click', (event) => {
			event.stopPropagation();
			this.map.update({
				location: {
					center: feature.geometry.coordinates,
					zoom: Math.max(this.map.zoom, 15)
				}
			});
			this.setValue(point);
		});

		return new ymaps3.YMapMarker({
			coordinates: feature.geometry.coordinates,
			zIndex: (active) ? 1000 : 0
		}, el_marker);
	}

	createCluster(coordinates, features) {
		let active = features.some((feature) => feature.properties.point.id === this.current?.id),
			icons = this.clusterPreset.icons,
			icon = icons[(features.length >= 100) ? icons.length - 1 : 0],
			el_cluster = document.createElement('div');

		el_cluster.className = 'apiship-map-cluster';
		el_cluster.textContent = String(features.length);
		el_cluster.style.width = icon.size[0] + 'px';
		el_cluster.style.height = icon.size[1] + 'px';
		el_cluster.style.transform = 'translate(' + icon.offset[0] + 'px, ' + icon.offset[1] + 'px)';
		el_cluster.style.backgroundImage = 'url("' + this.markers[(active) ? 'cluster-active' : 'cluster-default'] + '")';
		el_cluster.addEventListener('click', (event) => {
			event.stopPropagation();
			if (this.map.zoom < 14) {
				this.map.update({location: {center: coordinates, zoom: this.map.zoom + 1}});
			} else {
				this.openPanel(features.map((feature) => feature.properties.point));
			}
		});

		return new ymaps3.YMapMarker({coordinates: coordinates, zIndex: (active) ? 1000 : 0}, el_cluster);
	}

	async getPointsData() {
		let data = {
				context: this.options.context,
				shipping: this.options.shipping,
				order_id: this.options.order_id,
				operation: this.options.operation,
				file: ''
			},
			response = await this.ajax.sendAjax('getPointsData', data),
			files = Object.values(response.files);
		if (files.length === 0) {
			throw new Error(Joomla.Text._('PLG_RADICALMART_SHIPPING_APISHIP_ERROR_POINTS_FILES_NOT_FOUND'));
		}

		let results = await Promise.allSettled(files.map(async (file) => {
				let rows = await this.ajax.sendAjax('getPoints', {...data, file: file.file});
				rows.forEach((point) => {
					point.id = Number(point.id);
					point.providerTitle = Joomla.Text._('PLG_RADICALMART_SHIPPING_APISHIP_PROVIDER_' + point.providerKey);
					point.title = point.providerTitle + ' - ' + point.name;
					point.display = point.providerTitle + ' - ' + point.address;
					point.marker = this.markers[point.providerKey] || this.markers.default;

					if (this.pointDataFilter(response.filters, point)) {
						this.rows.push(point);
					}
				});
			})),
			failed = results.filter((result) => result.status === 'rejected');
		if (failed.length === results.length) {
			throw failed[0].reason;
		}
		failed.forEach((result) => {
			console.warn(result.reason);
		});
		if (this.rows.length === 0) {
			throw new Error(Joomla.Text._('PLG_RADICALMART_SHIPPING_APISHIP_ERROR_NO_PICKUP_POINTS'));
		}

		this.providers = new Set(this.rows.map((point) => point.providerKey));
		this.activeProviders = new Set(this.providers);
	}

	pointDataFilter(filters, point) {
		// Check CoD
		if (!point.hasOwnProperty('cod')) {
			point.cod = 1;
		}
		point.cod = (parseInt(point.cod, 10) === 1);
		if (filters.cod && !point.cod) {
			return false;
		}

		// Check limits
		if (!point.hasOwnProperty('limits') || !point.limits) {
			point.limits = {};
		}
		if (!filters.places) {
			return true;
		}

		let point_limit = {
				maxSizeA: point.limits.maxSizeA != null ? Number(point.limits.maxSizeA) : null,
				maxSizeB: point.limits.maxSizeB != null ? Number(point.limits.maxSizeB) : null,
				maxSizeC: point.limits.maxSizeC != null ? Number(point.limits.maxSizeC) : null,
				maxSizeSum: point.limits.maxSizeSum != null ? Number(point.limits.maxSizeSum) : null,
				minWeight: point.limits.minWeight != null ? Number(point.limits.minWeight) : null,
				maxWeight: point.limits.maxWeight != null ? Number(point.limits.maxWeight) : null,
				maxVolume: point.limits.maxVolume != null ? Number(point.limits.maxVolume) : null
			},
			infinity = Number.POSITIVE_INFINITY,
			point_limit_dimensions = [
				point_limit.maxSizeA == null ? infinity : point_limit.maxSizeA,
				point_limit.maxSizeB == null ? infinity : point_limit.maxSizeB,
				point_limit.maxSizeC == null ? infinity : point_limit.maxSizeC
			].sort((a, b) => a - b);
		for (let place of filters.places) {
			// Check weight
			if (point_limit.minWeight != null && place.weight < point_limit.minWeight) {
				return false;
			}
			if (point_limit.maxWeight != null && place.weight > point_limit.maxWeight) {
				return false;
			}

			// Size sum
			if (point_limit.maxSizeSum != null) {
				let sum = place.length + place.width + place.height;
				if (sum > point_limit.maxSizeSum) {
					return false;
				}
			}

			// Check volume
			if (point_limit.maxVolume != null) {
				let volume = place.length * place.width * place.height;
				if (volume > point_limit.maxVolume) {
					return false;
				}
			}

			// Check sizes
			let place_dimensions = [place.length, place.width, place.height].sort((a, b) => a - b);
			for (let i = 0; i < 3; i++) {
				if (place_dimensions[i] > point_limit_dimensions[i]) {
					return false;
				}
			}
		}

		return true;
	}

	showPoints() {
		let bounds = this.map.bounds;
		if (!bounds) {
			return;
		}

		let features = [],
			current = this.rows.find((point) => point.id === this.current?.id),
			points = (current) ? [current, ...this.rows.filter((point) => point.id !== current.id)] : this.rows,
			minLongitude = Math.min(bounds[0][0], bounds[1][0]),
			maxLongitude = Math.max(bounds[0][0], bounds[1][0]),
			minLatitude = Math.min(bounds[0][1], bounds[1][1]),
			maxLatitude = Math.max(bounds[0][1], bounds[1][1]);

		for (let point of points) {
			let active = point.id === this.current?.id,
				inBounds = point.lng >= minLongitude && point.lng <= maxLongitude
					&& point.lat >= minLatitude && point.lat <= maxLatitude;
			if (!active && (!this.activeProviders.has(point.providerKey) || !inBounds)) {
				continue;
			}

			features.push({
				type: 'Feature',
				id: String(point.id) + ((active) ? '_active' : ''),
				geometry: {type: 'Point', coordinates: [Number(point.lng), Number(point.lat)]},
				properties: {point: point}
			});
			if (features.length >= 100) {
				break;
			}
		}

		this.clusterer.update({features: features});
	}

	loadFilters() {
		let controls = new ymaps3.YMapControls({position: 'top right'});
		this.providers.forEach((providerKey) => {
			let button = new ymaps3.YMapControlButton({
				text: Joomla.Text._('PLG_RADICALMART_SHIPPING_APISHIP_PROVIDER_' + providerKey),
				background: '#0d6efd',
				color: '#ffffff',
				onClick: () => {
					if (this.activeProviders.has(providerKey)) {
						this.activeProviders.delete(providerKey);
					} else {
						this.activeProviders.add(providerKey);
					}

					let active = this.activeProviders.has(providerKey);
					button.update({
						background: (active) ? '#0d6efd' : '#ffffff',
						color: (active) ? '#ffffff' : '#212529'
					});
					this.showPoints();
				}
			});
			controls.addChild(button);
		});
		this.map.addChild(controls);
	}

	openPanel(points) {
		this.el_panel_items.innerHTML = points.map((point) => this.interpolateTemplate(point)).join('<hr>');
		ElementsUtil.getElementsByAttribute(this.attribute, 'select', this.el_panel_items).forEach((el_button) => {
			el_button.addEventListener('click', (event) => {
				event.preventDefault();
				let id = parseInt(el_button.getAttribute('data-point_id'), 10),
					point = this.rows.find((row) => row.id === id);
				if (point) {
					this.setValue(point);
				}
			});
		});

		this.el_panel.style.display = '';
		EventsUtil.triggerCustomEvent('balloonopen', {instance: this}, this.el_container, this.constructor.name);
	}

	closePanel() {
		if (this.el_panel.style.display === 'none') {
			return;
		}

		this.el_panel.style.display = 'none';
		EventsUtil.triggerCustomEvent('balloonclose', {instance: this}, this.el_container, this.constructor.name);
	}

	interpolateTemplate(point) {
		let template = this.itemTemplate;
		if (!template) {
			let el_link = document.createElement('a');
			el_link.setAttribute(this.attribute, 'select');
			el_link.setAttribute('data-point_id', '{point.id}');
			el_link.style.display = 'block';
			el_link.innerHTML = '{point.providerTitle} - {point.address}';
			template = el_link.outerHTML;
		}

		return template.replace(/\{point\.(\w+)}/g, (match, key) => {
			return point[key] !== undefined ? point[key] : '';
		});
	}

	setValue(point) {
		let mapping = {
				id: 'id',
				title: 'title',
				lat: 'latitude',
				lng: 'longitude',
				address: 'address',
				countryCode: 'countryCode',
				providerKey: 'providerKey',
				display: 'display'
			},
			el_address = ElementsUtil.getElementByAttribute(this.attribute, 'input_address', this.el_container);

		Object.keys(mapping).forEach((key) => {
			let el_input = ElementsUtil.getElementByAttribute(this.attribute, 'input_' + mapping[key], this.el_container);
			if (el_input) {
				el_input.value = point[key] ?? '';
			}
		});
		this.current = {id: point.id, coordinates: [Number(point.lng), Number(point.lat)]};
		this.closePanel();
		this.showPoints();
		if (el_address) {
			el_address.dispatchEvent(new Event('change'));
		}
	}
}

// Loader
document.addEventListener('DOMContentLoaded', () => {
	ClassLoaderUtil.toElements(
		ElementsUtil.getElementsByAttribute('radicalmart-shipping-apiship-field-points', 'container'),
		RadicalMartShippingApiShipFieldPoints
	).forEach((item) => {
		item.instance.initialization(item.target).then();
	});
});
